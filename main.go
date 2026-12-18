// Happy Exile: planificador de builds para Path of Exile 2.
// Servidor local que une la interfaz web, el motor de Path of Building 2 y los precios de poe.ninja.
package main

import (
	"archive/zip"
	"bufio"
	"bytes"
	"compress/zlib"
	"crypto/sha256"
	"embed"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

// la rellena el compilador con el archivo VERSION
var version = "0.0.0"

const addr = "127.0.0.1:47615"

//go:embed web datos/arbol.json datos/crafteo.json datos/es.json datos/iconos.json datos/arte.json datos/comercio.json
var content embed.FS

//go:embed motor.zip
var motorZip []byte

var home string // carpeta de datos (junto al programa si se puede escribir)

/* ---------------------------------------------------------------- motor */
type engine struct {
	mu   sync.Mutex
	cmd  *exec.Cmd
	in   io.WriteCloser
	out  *bufio.Reader
	last string // última build buena, para recuperarse si el motor se cierra
}

var engines = map[string]*engine{}
var engMu sync.Mutex
var windows atomic.Int32  // ventanas conectadas
var lastSeen atomic.Int64 // última vez que hubo una ventana o alguien pidió abrirla
var opening atomic.Bool   // se está abriendo la primera ventana
var abrupt bool           // la sesión anterior no se cerró bien
var useGPU = true

func getEngine(slot string) *engine {
	engMu.Lock()
	defer engMu.Unlock()
	e := engines[slot]
	if e == nil {
		e = &engine{}
		engines[slot] = e
	}
	return e
}
func (e *engine) start() error {
	dir := filepath.Join(home, "motor")
	bin := filepath.Join(dir, "luajit")
	if runtime.GOOS == "windows" {
		bin += ".exe"
	}
	if v := os.Getenv("HAPPY_LUAJIT"); v != "" {
		bin = v
	}
	e.cmd = exec.Command(bin, filepath.Join("..", "puente.lua"))
	e.cmd.Dir = filepath.Join(dir, "src")
	hide(e.cmd)
	lf, _ := os.Create(filepath.Join(home, "motor.log"))
	e.cmd.Stderr = lf
	var err error
	if e.in, err = e.cmd.StdinPipe(); err != nil {
		return err
	}
	o, err := e.cmd.StdoutPipe()
	if err != nil {
		return err
	}
	e.out = bufio.NewReaderSize(o, 1<<20)
	if err = e.cmd.Start(); err != nil {
		e.cmd = nil
		return err
	}
	limit(e.cmd.Process.Pid, 1600<<20)
	log.Print("motor en marcha")
	for {
		l, err := e.out.ReadString('\n')
		if err != nil {
			e.stop()
			return errors.New("el motor no ha arrancado; mira motor.log")
		}
		if strings.Contains(l, `"ready"`) {
			return nil
		}
	}
}
func (e *engine) stop() {
	if e.cmd != nil && e.cmd.Process != nil {
		e.cmd.Process.Kill()
		e.cmd.Wait()
	}
	e.cmd = nil
}
func (e *engine) raw(cmd string, p json.RawMessage) ([]byte, error) {
	if len(p) == 0 {
		p = json.RawMessage("{}")
	}
	var b bytes.Buffer
	json.Compact(&b, p)
	if _, err := fmt.Fprintf(e.in, `{"cmd":%q,"p":%s}`+"\n", cmd, b.String()); err != nil {
		return nil, err
	}
	type res struct {
		l   []byte
		err error
	}
	ch := make(chan res, 1)
	go func() { l, err := e.out.ReadBytes('\n'); ch <- res{l, err} }()
	select {
	case r := <-ch:
		return r.l, r.err
	case <-time.After(90 * time.Second):
		e.stop()
		return nil, errors.New("el motor tarda demasiado")
	}
}
func (e *engine) call(cmd string, p json.RawMessage) ([]byte, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.cmd == nil {
		if err := e.start(); err != nil {
			return nil, err
		}
		if e.last != "" && cmd != "load" && cmd != "new" {
			x, _ := json.Marshal(map[string]string{"xml": e.last})
			e.raw("load", x)
		}
	}
	r, err := e.raw(cmd, p)
	if err != nil {
		e.stop()
		return nil, err
	}
	if cmd == "xml" {
		var v struct{ R struct{ Xml string } }
		if json.Unmarshal(r, &v) == nil && v.R.Xml != "" {
			e.last = v.R.Xml
		}
	}
	return r, nil
}

/* ---------------------------------------------------------------- códigos de importación */
var pobbin = regexp.MustCompile(`^https?://pobb\.in/(?:u/[^/]+/)?([\w-]+)/?$`)

func decodeCode(s string) (string, error) {
	s = strings.TrimSpace(s)
	if strings.HasPrefix(s, "<?xml") || strings.HasPrefix(s, "<PathOfBuilding") {
		return s, nil
	}
	if m := pobbin.FindStringSubmatch(s); m != nil {
		r, err := get("https://pobb.in/"+m[1]+"/raw", 1<<22)
		if err != nil {
			return "", errors.New("enlace")
		}
		s = strings.TrimSpace(string(r))
	} else if strings.Contains(s, "poe.ninja") {
		return "", errors.New("ninja")
	} else if strings.HasPrefix(s, "http") {
		return "", errors.New("web")
	}
	s = strings.NewReplacer("-", "+", "_", "/", "\n", "", "\r", "", " ", "").Replace(s)
	s = strings.TrimRight(s, "=")
	b, err := base64.RawStdEncoding.DecodeString(s)
	if err != nil {
		return "", errors.New("codigo")
	}
	z, err := zlib.NewReader(bytes.NewReader(b))
	if err != nil {
		return "", errors.New("codigo")
	}
	x, err := io.ReadAll(io.LimitReader(z, 32<<20))
	if err != nil {
		return "", errors.New("codigo")
	}
	return string(x), nil
}
func encodeCode(x string) string {
	var b bytes.Buffer
	w, _ := zlib.NewWriterLevel(&b, 9)
	w.Write([]byte(x))
	w.Close()
	return strings.NewReplacer("+", "-", "/", "_").Replace(base64.StdEncoding.EncodeToString(b.Bytes()))
}

/* ---------------------------------------------------------------- red y precios */
var client = &http.Client{Timeout: 25 * time.Second}

func get(u string, max int64) ([]byte, error) {
	q, _ := http.NewRequest("GET", u, nil)
	contact := loadSettings()["contact"]
	if contact == "" || !strings.HasPrefix(u, ninja) {
		contact = "programa personal, sin web"
	}
	q.Header.Set("User-Agent", "HappyExile/"+version+" (planificador local PoE2; contacto: "+contact+")")
	r, err := client.Do(q)
	if err != nil {
		return nil, err
	}
	defer r.Body.Close()
	if r.StatusCode != 200 {
		return nil, fmt.Errorf("HTTP %d", r.StatusCode)
	}
	return io.ReadAll(io.LimitReader(r.Body, max))
}

type price struct {
	D    float64 `json:"d"`           // valor en orbes divinos
	N    int     `json:"n,omitempty"` // anuncios
	Base string  `json:"b,omitempty"`
	Type string  `json:"t,omitempty"`
	Lvl  int     `json:"l,omitempty"`
	Icon string  `json:"i,omitempty"`
}
type prices struct {
	League  string             `json:"league"`
	Time    int64              `json:"time"`
	Exalted float64            `json:"exalted"`
	Chaos   float64            `json:"chaos"`
	Items   map[string]price   `json:"items"`
	Uniques map[string][]price `json:"uniques"`
	Failed  []string           `json:"failed,omitempty"`
}

var exTypes = []string{"Currency", "Essences", "Ritual", "Abyss", "Runes", "SoulCores", "Idols", "LineageSupportGems", "UncutGems", "Breach", "Verisium", "Forgemarks", "Delirium"}
var unTypes = []string{"UniqueWeapons", "UniqueArmours", "UniqueAccessories", "UniqueFlasks", "UniqueCharms", "UniqueJewels"}
var priceMu sync.Mutex
var ninja = "https://poe.ninja"

func slug(s string) string { return regexp.MustCompile(`[^A-Za-z0-9]+`).ReplaceAllString(s, "-") }

func parseExchange(b []byte, p *prices) error {
	var v struct {
		Core struct {
			Items   []struct{ Id, Name string }
			Rates   map[string]float64
			Primary string
		}
		Items []struct{ Id, Name string }
		Lines []struct {
			Id           string
			PrimaryValue float64
		}
	}
	if err := json.Unmarshal(b, &v); err != nil {
		return err
	}
	names := map[string]string{}
	for _, i := range v.Core.Items {
		names[i.Id] = i.Name
	}
	for _, i := range v.Items {
		names[i.Id] = i.Name
	}
	if r := v.Core.Rates["exalted"]; r > 0 {
		p.Exalted = r
	}
	if r := v.Core.Rates["chaos"]; r > 0 {
		p.Chaos = r
	}
	for _, l := range v.Lines {
		if n := names[l.Id]; n != "" && l.PrimaryValue > 0 {
			p.Items[n] = price{D: l.PrimaryValue}
		}
	}
	return nil
}
func parseUniques(b []byte, p *prices, typ string) error {
	var v struct {
		Lines []struct {
			Name, BaseType string
			PrimaryValue   float64
			ListingCount   int
			LevelRequired  int
			Icon           string
		}
	}
	if err := json.Unmarshal(b, &v); err != nil {
		return err
	}
	for _, l := range v.Lines {
		if l.PrimaryValue > 0 {
			icon := ""
			if strings.HasPrefix(l.Icon, "https://web.poecdn.com/") {
				icon = l.Icon
			}
			p.Uniques[l.Name] = append(p.Uniques[l.Name], price{D: l.PrimaryValue, N: l.ListingCount, Base: l.BaseType, Type: typ, Lvl: l.LevelRequired, Icon: icon})
		}
	}
	return nil
}
func getPrices(league string, force bool) (*prices, error) {
	priceMu.Lock()
	defer priceMu.Unlock()
	file := filepath.Join(home, "cache", "precios3-"+slug(league)+".json")
	var old *prices
	if b, err := os.ReadFile(file); err == nil {
		var p prices
		if json.Unmarshal(b, &p) == nil {
			old = &p
			age := time.Since(time.Unix(p.Time, 0))
			// poe.ninja se actualiza cada hora: no pedimos más a menudo
			if age < 10*time.Minute || (!force && age < time.Hour && len(p.Failed) == 0) {
				return &p, nil
			}
		}
	}
	p := &prices{League: league, Time: time.Now().Unix(), Items: map[string]price{}, Uniques: map[string][]price{}}
	ok := 0
	for k, list := range [][]string{exTypes, unTypes} {
		for _, t := range list {
			path := "exchange/current/overview"
			if k == 1 {
				path = "stash/current/item/overview"
			}
			b, err := get(ninja+"/poe2/api/economy/"+path+"?league="+url.QueryEscape(league)+"&type="+t, 32<<20)
			if err == nil {
				if k == 0 {
					err = parseExchange(b, p)
				} else {
					err = parseUniques(b, p, t)
				}
			}
			if err != nil {
				p.Failed = append(p.Failed, t)
				if ok == 0 && len(p.Failed) > 1 {
					if old != nil {
						return old, nil
					}
					return nil, errors.New("precios")
				}
			} else {
				ok++
			}
			time.Sleep(200 * time.Millisecond)
		}
	}
	p.Items["Divine Orb"] = price{D: 1}
	b, _ := json.Marshal(p)
	os.MkdirAll(filepath.Dir(file), 0o755)
	os.WriteFile(file, b, 0o644)
	return p, nil
}

/* ---------------------------------------------------------------- archivos */
func loadSettings() map[string]string {
	m := map[string]string{}
	if b, err := os.ReadFile(filepath.Join(home, "ajustes.json")); err == nil {
		json.Unmarshal(b, &m)
	}
	return m
}

var badName = regexp.MustCompile(`[<>:"/\\|?*\x00-\x1f]`)

func cleanName(s string) string {
	s = strings.Trim(badName.ReplaceAllString(s, " "), " .")
	if r := []rune(s); len(r) > 80 {
		s = string(r[:80])
	}
	if s == "" {
		s = "Sin nombre"
	}
	return s
}

type buildFile struct {
	Name  string `json:"name"`
	Path  string `json:"path"`
	Time  int64  `json:"time"`
	Class string `json:"class"`
	Asc   string `json:"asc"`
	Level string `json:"level"`
}

var attrRe = regexp.MustCompile(`<Build [^>]*>`)

func attr(tag, k string) string {
	m := regexp.MustCompile(` ` + k + `="([^"]*)"`).FindStringSubmatch(tag)
	if m == nil {
		return ""
	}
	return m[1]
}
func listBuilds(dir string) []buildFile {
	l := []buildFile{}
	filepath.WalkDir(dir, func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || !strings.EqualFold(filepath.Ext(p), ".xml") || len(l) > 500 {
			return nil
		}
		i, err := d.Info()
		if err != nil {
			return nil
		}
		f, err := os.Open(p)
		if err != nil {
			return nil
		}
		b := make([]byte, 4096)
		n, _ := io.ReadFull(f, b)
		f.Close()
		tag := attrRe.FindString(string(b[:n]))
		rel, _ := filepath.Rel(dir, p)
		l = append(l, buildFile{strings.TrimSuffix(rel, filepath.Ext(rel)), rel, i.ModTime().Unix(), attr(tag, "className"), attr(tag, "ascendClassName"), attr(tag, "level")})
		return nil
	})
	sort.Slice(l, func(a, b int) bool { return l[a].Time > l[b].Time })
	return l
}
func pobDirs() []string {
	h, _ := os.UserHomeDir()
	r := []string{}
	for _, b := range []string{filepath.Join(h, "Documents"), filepath.Join(h, "OneDrive", "Documents"), filepath.Join(h, "OneDrive", "Documentos"), os.Getenv("APPDATA")} {
		if b == "" {
			continue
		}
		d := filepath.Join(b, "Path of Building (PoE2)", "Builds")
		if s, err := os.Stat(d); err == nil && s.IsDir() {
			r = append(r, d)
		}
	}
	return r
}

// webs que se pueden abrir en el navegador del usuario
var openable = map[string]bool{"maxroll.gg": true, "mobalytics.gg": true, "poe.ninja": true, "pobb.in": true, "poe2db.tw": true, "pathofexile2.com": true, "pathofexile.com": true, "youtube.com": true}

type guideDir struct{ key, path string }

func gameGuides() string {
	if d := knownFolder("docs"); d != "" {
		return filepath.Join(d, "My Games", "Path of Exile 2", "BuildPlanner")
	}
	return ""
}
func guideDirs() []guideDir {
	r := []guideDir{{"mias", filepath.Join(home, "guias")}}
	if d := knownFolder("down"); d != "" {
		r = append(r, guideDir{"descargas", d})
	}
	if d := gameGuides(); d != "" {
		r = append(r, guideDir{"juego", d})
	}
	return r
}

type guideFile struct {
	Name string `json:"name"`
	Path string `json:"path"`
	Dir  string `json:"dir"`
	Time int64  `json:"time"`
	Asc  string `json:"asc"`
	Auth string `json:"author"`
}

// listGuides busca archivos .build sueltos en esas carpetas, sin entrar en subcarpetas.
func listGuides() []guideFile {
	l := []guideFile{}
	seen := map[string]bool{}
	for _, d := range guideDirs() {
		es, _ := os.ReadDir(d.path)
		for _, e := range es {
			if e.IsDir() || !strings.EqualFold(filepath.Ext(e.Name()), ".build") {
				continue
			}
			s, err := e.Info()
			if err != nil || s.Size() > 4<<20 {
				continue
			}
			b, err := os.ReadFile(filepath.Join(d.path, e.Name()))
			var v struct{ Name, Ascendancy, Author string }
			if err != nil || json.Unmarshal(bytes.TrimPrefix(b, []byte("\xef\xbb\xbf")), &v) != nil {
				continue
			}
			h := sha256.Sum256(b)
			if k := string(h[:]); seen[k] {
				continue
			} else {
				seen[k] = true
			}
			if v.Name == "" {
				v.Name = strings.TrimSuffix(e.Name(), filepath.Ext(e.Name()))
			}
			l = append(l, guideFile{v.Name, e.Name(), d.key, s.ModTime().Unix(), v.Ascendancy, v.Author})
		}
	}
	sort.Slice(l, func(i, j int) bool { return l[i].Time > l[j].Time })
	if len(l) > 60 {
		l = l[:60]
	}
	return l
}
func inside(dir, rel string) (string, bool) {
	p := filepath.Join(dir, filepath.FromSlash(rel))
	r, err := filepath.Rel(dir, p)
	return p, err == nil && r != ".." && !strings.HasPrefix(r, ".."+string(filepath.Separator)) && filepath.IsLocal(r)
}

func exeDir() string {
	f, _ := os.Executable()
	return filepath.Dir(f)
}

// findHome elige la carpeta de datos: junto al programa o, si ahí no se puede escribir, la del usuario.
func findHome() error {
	if v := os.Getenv("HAPPY_HOME"); v != "" {
		home = v
	} else {
		exe, err := os.Executable()
		if err != nil {
			return err
		}
		home = filepath.Join(filepath.Dir(exe), "datos")
		if err := os.MkdirAll(home, 0o755); err == nil {
			t := filepath.Join(home, ".prueba")
			if err = os.WriteFile(t, nil, 0o644); err == nil {
				os.Remove(t)
			} else {
				home = ""
			}
		} else {
			home = ""
		}
		if home == "" {
			c, err := os.UserConfigDir()
			if err != nil {
				return err
			}
			home = filepath.Join(c, "HappyExile")
		}
	}
	return nil
}

func prepareHome() error {
	for _, d := range []string{"builds", "cache"} {
		if err := os.MkdirAll(filepath.Join(home, d), 0o755); err != nil {
			return err
		}
	}
	// el motor se descomprime la primera vez y cuando cambia la versión
	h := sha256.Sum256(motorZip)
	id := hex.EncodeToString(h[:8])
	dir := filepath.Join(home, "motor")
	if b, _ := os.ReadFile(filepath.Join(dir, "version.txt")); string(b) == id {
		return nil
	}
	z, err := zip.NewReader(bytes.NewReader(motorZip), int64(len(motorZip)))
	if err != nil {
		return err
	}
	os.RemoveAll(dir)
	for _, f := range z.File {
		p, ok := inside(dir, f.Name)
		if !ok {
			return errors.New("archivo no válido en el motor")
		}
		if f.FileInfo().IsDir() {
			os.MkdirAll(p, 0o755)
			continue
		}
		os.MkdirAll(filepath.Dir(p), 0o755)
		r, err := f.Open()
		if err != nil {
			return err
		}
		w, err := os.OpenFile(p, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o755)
		if err != nil {
			r.Close()
			return err
		}
		_, err = io.Copy(w, r)
		r.Close()
		w.Close()
		if err != nil {
			return err
		}
	}
	return os.WriteFile(filepath.Join(dir, "version.txt"), []byte(id), 0o644)
}

/* ---------------------------------------------------------------- servidor */
func reply(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{"ok": true, "r": v})
}
func fail(w http.ResponseWriter, err string) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{"ok": false, "e": err})
}

type M = map[string]any

func routes() http.Handler {
	mux := http.NewServeMux()
	api := func(path string, f func(w http.ResponseWriter, p map[string]string)) {
		mux.HandleFunc("POST /api/"+path, func(w http.ResponseWriter, r *http.Request) {
			p := map[string]string{}
			if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<20)).Decode(&p); err != nil && err != io.EOF {
				fail(w, "datos")
				return
			}
			f(w, p)
		})
	}
	mux.HandleFunc("POST /api/m/{slot}/{cmd}", func(w http.ResponseWriter, r *http.Request) {
		slot := r.PathValue("slot")
		if slot != "a" && slot != "b" {
			fail(w, "ranura")
			return
		}
		b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 16<<20))
		if err != nil || (len(b) > 0 && !json.Valid(b)) {
			fail(w, "datos")
			return
		}
		out, err := getEngine(slot).call(r.PathValue("cmd"), b)
		if err != nil {
			fail(w, err.Error())
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write(out)
	})
	api("decode", func(w http.ResponseWriter, p map[string]string) {
		x, err := decodeCode(p["code"])
		if err != nil {
			fail(w, err.Error())
			return
		}
		reply(w, M{"xml": x})
	})
	api("encode", func(w http.ResponseWriter, p map[string]string) { reply(w, M{"code": encodeCode(p["xml"])}) })
	builds := func() string { return filepath.Join(home, "builds") }
	api("builds", func(w http.ResponseWriter, p map[string]string) {
		pob := []buildFile{}
		for i, d := range pobDirs() {
			for _, b := range listBuilds(d) {
				b.Path = fmt.Sprintf("%d|%s", i, b.Path)
				pob = append(pob, b)
			}
		}
		reply(w, M{"mine": listBuilds(builds()), "pob": pob})
	})
	api("save", func(w http.ResponseWriter, p map[string]string) {
		n := cleanName(p["name"])
		f := filepath.Join(builds(), n+".xml")
		if _, err := os.Stat(f); err == nil && p["over"] != "1" {
			fail(w, "existe")
			return
		}
		tmp := f + ".tmp"
		if err := os.WriteFile(tmp, []byte(p["xml"]), 0o644); err != nil {
			fail(w, "guardar")
			return
		}
		if err := os.Rename(tmp, f); err != nil {
			fail(w, "guardar")
			return
		}
		reply(w, M{"name": n, "path": n + ".xml"})
	})
	api("open", func(w http.ResponseWriter, p map[string]string) {
		dir, rel := builds(), p["path"]
		if p["src"] == "pob" {
			var i int
			k := strings.SplitN(rel, "|", 2)
			fmt.Sscan(k[0], &i)
			d := pobDirs()
			if len(k) != 2 || i < 0 || i >= len(d) {
				fail(w, "archivo")
				return
			}
			dir, rel = d[i], k[1]
		}
		f, ok := inside(dir, rel)
		if !ok {
			fail(w, "archivo")
			return
		}
		b, err := os.ReadFile(f)
		if err != nil {
			fail(w, "archivo")
			return
		}
		reply(w, M{"xml": string(b)})
	})
	api("delete", func(w http.ResponseWriter, p map[string]string) {
		f, ok := inside(builds(), p["path"])
		if !ok || !strings.EqualFold(filepath.Ext(f), ".xml") {
			fail(w, "archivo")
			return
		}
		// no se borra del todo: pasa a una papelera dentro de la carpeta de datos
		bin := filepath.Join(home, "papelera")
		os.MkdirAll(bin, 0o755)
		if err := os.Rename(f, filepath.Join(bin, fmt.Sprintf("%d %s", time.Now().Unix(), filepath.Base(f)))); err != nil {
			fail(w, "archivo")
			return
		}
		reply(w, true)
	})
	api("leagues", func(w http.ResponseWriter, p map[string]string) {
		b, err := get(ninja+"/poe2/api/economy/leagues", 1<<20)
		var l []struct {
			Id   string `json:"id"`
			Name string `json:"name"`
		}
		if err != nil || json.Unmarshal(b, &l) != nil || len(l) == 0 {
			fail(w, "red")
			return
		}
		reply(w, l)
	})
	api("prices", func(w http.ResponseWriter, p map[string]string) {
		r, err := getPrices(p["league"], p["force"] == "1")
		if err != nil {
			fail(w, "precios")
			return
		}
		reply(w, r)
	})
	api("settings", func(w http.ResponseWriter, p map[string]string) {
		s := loadSettings()
		for k, v := range p {
			s[k] = v
		}
		if len(p) > 0 {
			b, _ := json.MarshalIndent(s, "", "  ")
			os.WriteFile(filepath.Join(home, "ajustes.json"), b, 0o644)
		}
		reply(w, M{"s": s, "version": version, "home": home, "brusco": abrupt, "grafica": useGPU})
	})
	// guías en el formato oficial del juego (.build)
	api("guias", func(w http.ResponseWriter, p map[string]string) { reply(w, listGuides()) })
	api("guia", func(w http.ResponseWriter, p map[string]string) {
		for _, d := range guideDirs() {
			if d.key != p["dir"] {
				continue
			}
			if f, ok := inside(d.path, p["path"]); ok && strings.EqualFold(filepath.Ext(f), ".build") {
				if s, err := os.Stat(f); err == nil && s.Size() < 4<<20 {
					if b, err := os.ReadFile(f); err == nil {
						reply(w, M{"json": string(b)})
						return
					}
				}
			}
		}
		fail(w, "archivo")
	})
	api("guardaguia", func(w http.ResponseWriter, p map[string]string) {
		dir := filepath.Join(home, "guias")
		if p["juego"] == "1" {
			if dir = gameGuides(); dir == "" {
				fail(w, "guardar")
				return
			}
		}
		if !json.Valid([]byte(p["json"])) {
			fail(w, "guia")
			return
		}
		os.MkdirAll(dir, 0o755)
		n := cleanName(p["name"])
		f := filepath.Join(dir, n+".build")
		// nunca se pisa un archivo distinto
		for i := 2; i < 100; i++ {
			b, err := os.ReadFile(f)
			if err != nil || string(b) == p["json"] {
				break
			}
			f = filepath.Join(dir, fmt.Sprintf("%s (%d).build", n, i))
		}
		if err := os.WriteFile(f, []byte(p["json"]), 0o644); err != nil {
			fail(w, "guardar")
			return
		}
		reply(w, M{"path": f})
	})
	api("abrir", func(w http.ResponseWriter, p map[string]string) {
		u, err := url.Parse(p["url"])
		// el correo de sugerencias (y ningún otro) se abre con el programa de correo
		if err == nil && u.Scheme == "mailto" && strings.EqualFold(u.Opaque, "adrianalbarodri95@gmail.com") {
			openURL(u.String())
			reply(w, true)
			return
		}
		if err != nil || u.Scheme != "https" || u.User != nil || !openable[strings.TrimPrefix(u.Hostname(), "www.")] {
			fail(w, "enlace")
			return
		}
		openURL(u.String())
		reply(w, true)
	})
	mux.HandleFunc("GET /api/vivo", func(w http.ResponseWriter, r *http.Request) {
		windows.Add(1)
		defer windows.Add(-1)
		w.Header().Set("Content-Type", "text/event-stream")
		io.WriteString(w, ":ok\n\n")
		http.NewResponseController(w).Flush()
		<-r.Context().Done()
	})
	updateRoutes(api)
	api("otra", func(w http.ResponseWriter, p map[string]string) {
		if windows.Load() == 0 {
			showWindow()
		}
		reply(w, windows.Load())
	})
	api("hello", func(w http.ResponseWriter, p map[string]string) { reply(w, "happyexile") })
	// pesos de crafteo: archivo aparte para poder actualizarlo
	mux.HandleFunc("GET /datos/pesos.json", func(w http.ResponseWriter, r *http.Request) {
		for _, f := range []string{filepath.Join(home, "pesos.json"), filepath.Join(filepath.Dir(home), "pesos", "pesos.json"), filepath.Join(exeDir(), "pesos", "pesos.json")} {
			if b, err := os.ReadFile(f); err == nil && json.Valid(b) {
				w.Header().Set("Content-Type", "application/json")
				w.Write(b)
				return
			}
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte("null"))
	})
	var static http.Handler
	if d := os.Getenv("HAPPY_WEB"); d != "" {
		static = http.FileServer(http.Dir(d))
	} else {
		sub, _ := fs.Sub(content, "web")
		static = http.FileServer(http.FS(sub))
	}
	mux.Handle("GET /datos/", http.FileServer(http.FS(content)))
	mux.Handle("GET /", static)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// solo se atiende a esta misma ventana: ninguna web externa puede usar el servidor
		if r.Host != addr {
			http.Error(w, "host", 403)
			return
		}
		if r.Method != "GET" && r.Header.Get("X-Happy") != "1" {
			http.Error(w, "origen", 403)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; img-src 'self' data: https://web.poecdn.com; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'")
		mux.ServeHTTP(w, r)
	})
}

func main() {
	updated := len(os.Args) > 1 && os.Args[1] == reinicio
	if v := os.Getenv("HAPPY_NINJA"); v != "" {
		ninja = v
	}
	if v := os.Getenv("HAPPY_GITHUB"); v != "" {
		github = v
	}
	if err := findHome(); err != nil {
		alert("Happy Exile no ha podido preparar sus archivos: " + err.Error())
		os.Exit(1)
	}
	u := "http://" + addr + "/"
	// ya hay un Happy Exile: se trae su ventana al frente en vez de abrir otra
	avisa := func() bool {
		q, _ := http.NewRequest("POST", u+"api/otra", strings.NewReader("{}"))
		q.Header.Set("X-Happy", "1")
		r, e := (&http.Client{Timeout: 90 * time.Second}).Do(q)
		if e == nil {
			r.Body.Close()
		}
		focusWindow()
		return e == nil && r.StatusCode == 200
	}
	// tras una actualización el programa anterior aún no ha soltado el nombre, por eso no se mira
	if libre := soloUna(); !updated && !libre {
		avisa() // aunque aún esté arrancando, no se abre otro
		return
	}
	// y además el puerto: si ya hay uno abierto, no se tocan sus archivos
	l, err := listen(updated)
	if err != nil {
		if avisa() {
			return
		}
		alert("Happy Exile no puede abrirse porque otro programa usa su puerto (" + addr + ").")
		os.Exit(1)
	}
	if err := prepareHome(); err != nil {
		alert("Happy Exile no ha podido preparar sus archivos: " + err.Error())
		os.Exit(1)
	}
	lp := filepath.Join(home, "happyexile.log")
	if s, err := os.Stat(lp); err == nil && s.Size() > 256<<10 {
		os.Rename(lp, filepath.Join(home, "happyexile.anterior.log"))
	}
	if lf, err := os.OpenFile(lp, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644); err == nil {
		log.SetOutput(lf)
	}
	// si la marca sigue ahí, el programa o el PC se cerró de golpe: esta vez se abre sin la tarjeta gráfica
	mark := markFile()
	if _, err := os.Stat(mark); err == nil {
		abrupt = true
	}
	os.WriteFile(mark, nil, 0o644)
	useGPU = !abrupt && loadSettings()["grafica"] != "no"
	tot, free := memory()
	log.Printf("inicio %s, memoria %d MB (%d libres), cierre anterior correcto: %v, gráfica: %v", version, tot, free, !abrupt, useGPU)
	go func() {
		// esta versión arranca bien: ya no hace falta la anterior
		time.Sleep(5 * time.Second)
		if f, err := os.Executable(); err == nil {
			os.Remove(f + viejo)
		}
	}()
	if vf := filepath.Join(home, ".icono"); !sameFile(vf, version) {
		os.WriteFile(vf, []byte(version), 0o644)
		go refreshIcon()
	}
	go func() { getEngine("a").call("ping", nil) }()
	srv := &http.Server{Handler: routes(), ReadHeaderTimeout: 10 * time.Second}
	go srv.Serve(l)
	if os.Getenv("HAPPY_HEADLESS") != "" {
		select {}
	}
	if updated {
		// la ventana de antes sigue abierta y se vuelve a conectar sola; si no lo hace, se abre otra
		for i := 0; i < 12 && windows.Load() == 0; i++ {
			time.Sleep(time.Second)
		}
	}
	if !updated || windows.Load() == 0 {
		showWindow()
	}
	// sigue abierto mientras alguna ventana esté conectada; da un margen para arrancar y recargar
	lastSeen.Store(time.Now().Add(60 * time.Second).Unix())
	for time.Now().Unix()-lastSeen.Load() < 10 {
		if windows.Load() > 0 {
			opening.Store(false)
			lastSeen.Store(time.Now().Unix())
		}
		time.Sleep(time.Second)
	}
	for _, e := range engines {
		e.stop()
	}
	os.Remove(mark)
	log.Print("cierre correcto")
}

func markFile() string { return filepath.Join(home, ".abierto") }
func sameFile(f, want string) bool {
	b, err := os.ReadFile(f)
	return err == nil && string(b) == want
}

// showWindow abre la ventana una sola vez, aunque se pulse el icono varias veces seguidas.
func showWindow() {
	if !opening.CompareAndSwap(false, true) {
		return
	}
	lastSeen.Store(time.Now().Add(30 * time.Second).Unix())
	openWindow("http://"+addr+"/", useGPU)
	time.AfterFunc(25*time.Second, func() { opening.Store(false) })
}
