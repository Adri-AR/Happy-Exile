package main

// Actualizaciones: se miran las versiones publicadas en GitHub y, si el usuario quiere, se descarga
// el zip portable, se comprueba y se cambia el programa. La carpeta «datos» no se toca nunca.

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

// repo es «usuario/repositorio». Lo rellena el compilador; si está vacío, no hay actualizaciones.
var repo = ""
var github = "https://api.github.com"

const reinicio = "--actualizado"
const viejo = ".anterior"

type release struct {
	Version string `json:"version"`
	Notes   string `json:"notes"`
	Page    string `json:"page"`
	Size    int64  `json:"size"`
	url     string
	sum     string
}

var upd struct {
	sync.Mutex
	last  *release
	when  time.Time
	busy  bool
	done  int64
	fail  string
	ready bool
}

func exeName() string {
	if runtime.GOOS == "windows" {
		return "Happy Exile.exe"
	}
	return "Happy Exile"
}

// newer compara versiones del tipo 1.10.2 número a número.
func newer(a, b string) bool {
	var x, y [3]int
	fmt.Sscanf(strings.TrimPrefix(a, "v"), "%d.%d.%d", &x[0], &x[1], &x[2])
	fmt.Sscanf(strings.TrimPrefix(b, "v"), "%d.%d.%d", &y[0], &y[1], &y[2])
	for i := range x {
		if x[i] != y[i] {
			return x[i] > y[i]
		}
	}
	return false
}
func ghGet(c *http.Client, u string) (*http.Response, error) {
	q, err := http.NewRequest("GET", u, nil)
	if err != nil {
		return nil, err
	}
	q.Header.Set("User-Agent", "HappyExile/"+version)
	r, err := c.Do(q)
	if err != nil {
		return nil, err
	}
	if r.StatusCode != 200 {
		r.Body.Close()
		return nil, fmt.Errorf("HTTP %d", r.StatusCode)
	}
	return r, nil
}

// checkUpdate devuelve la versión publicada si es más nueva que esta; nil si no la hay.
func checkUpdate(force bool) (*release, error) {
	upd.Lock()
	defer upd.Unlock()
	if !force && time.Since(upd.when) < 6*time.Hour {
		return upd.last, nil
	}
	r, err := ghGet(client, github+"/repos/"+repo+"/releases/latest")
	if err != nil {
		return nil, err
	}
	defer r.Body.Close()
	var v struct {
		Tag    string `json:"tag_name"`
		Body   string `json:"body"`
		Page   string `json:"html_url"`
		Assets []struct {
			Name   string `json:"name"`
			URL    string `json:"browser_download_url"`
			Size   int64  `json:"size"`
			Digest string `json:"digest"`
		} `json:"assets"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4<<20)).Decode(&v); err != nil {
		return nil, err
	}
	upd.when, upd.last = time.Now(), nil
	if !newer(v.Tag, version) {
		return nil, nil
	}
	for _, a := range v.Assets {
		if strings.HasSuffix(strings.ToLower(a.Name), "portable.zip") {
			upd.last = &release{Version: strings.TrimPrefix(v.Tag, "v"), Notes: v.Body, Page: v.Page, Size: a.Size, url: a.URL, sum: strings.TrimPrefix(a.Digest, "sha256:")}
		}
	}
	return upd.last, nil
}

type counter struct{}

func (counter) Write(b []byte) (int, error) {
	upd.Lock()
	upd.done += int64(len(b))
	upd.Unlock()
	return len(b), nil
}

// install descarga y coloca la versión nueva. Si algo falla antes del cambio, el programa queda igual.
func install(v *release) error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	dir := filepath.Dir(exe)
	if v.Size <= 0 || v.Size > 300<<20 {
		return errors.New("tamaño")
	}
	r, err := ghGet(&http.Client{Timeout: 20 * time.Minute}, v.url)
	if err != nil {
		return err
	}
	defer r.Body.Close()
	var b bytes.Buffer
	if _, err := io.Copy(io.MultiWriter(&b, counter{}), io.LimitReader(r.Body, v.Size+1)); err != nil {
		return err
	}
	// GitHub publica la huella del archivo: si no coincide, no se instala
	h := sha256.Sum256(b.Bytes())
	if int64(b.Len()) != v.Size || v.sum == "" || hex.EncodeToString(h[:]) != strings.ToLower(v.sum) {
		return errors.New("la descarga no coincide con la publicada")
	}
	z, err := zip.NewReader(bytes.NewReader(b.Bytes()), int64(b.Len()))
	if err != nil {
		return err
	}
	files := map[string][]byte{}
	var bin []byte
	for _, f := range z.File {
		p := path.Clean(strings.ReplaceAll(f.Name, `\`, "/"))
		i := strings.Index(p, "/")
		if i < 0 || f.FileInfo().IsDir() {
			continue
		}
		p = p[i+1:] // sin la carpeta de arriba
		top, _, _ := strings.Cut(p, "/")
		if p != exeName() && p != "LEEME.txt" && top != "pesos" && top != "licencias" {
			continue
		}
		o, err := f.Open()
		if err != nil {
			return err
		}
		d, err := io.ReadAll(io.LimitReader(o, 200<<20))
		o.Close()
		if err != nil {
			return err
		}
		if p == exeName() {
			bin = d
		} else if _, ok := inside(dir, p); ok {
			files[p] = d
		}
	}
	if len(bin) < 1<<20 || runtime.GOOS == "windows" && string(bin[:2]) != "MZ" {
		return errors.New("el zip no trae el programa")
	}
	nuevo := exe + ".nuevo"
	if err := os.WriteFile(nuevo, bin, 0o755); err != nil {
		return errors.New("permiso")
	}
	os.Remove(exe + viejo)
	// Windows deja cambiar de nombre un programa abierto, aunque no sobrescribirlo
	if err := os.Rename(exe, exe+viejo); err != nil {
		os.Remove(nuevo)
		return errors.New("permiso")
	}
	if err := os.Rename(nuevo, exe); err != nil {
		os.Rename(exe+viejo, exe)
		return errors.New("permiso")
	}
	for p, d := range files {
		f, _ := inside(dir, p)
		os.MkdirAll(filepath.Dir(f), 0o755)
		if err := os.WriteFile(f, d, 0o644); err != nil {
			log.Print("actualizar: ", err)
		}
	}
	return nil
}

// relaunch cierra este programa y abre el nuevo, que espera a que el puerto quede libre.
func relaunch() {
	exe, err := os.Executable()
	if err != nil {
		return
	}
	for _, e := range engines {
		e.stop()
	}
	os.Remove(markFile())
	c := exec.Command(exe, reinicio)
	c.Dir = filepath.Dir(exe)
	if err := c.Start(); err != nil {
		// no arranca: se vuelve a la versión anterior
		os.Rename(exe, exe+".roto")
		os.Rename(exe+viejo, exe)
		exec.Command(exe, reinicio).Start()
	}
	os.Exit(0)
}

// listen abre el puerto; tras actualizar, espera a que lo suelte el programa anterior.
func listen(wait bool) (net.Listener, error) {
	for i := 0; ; i++ {
		l, err := net.Listen("tcp", addr)
		if err == nil || !wait || i > 100 {
			return l, err
		}
		time.Sleep(200 * time.Millisecond)
	}
}

func updateRoutes(api func(string, func(http.ResponseWriter, map[string]string))) {
	api("actualiza", func(w http.ResponseWriter, p map[string]string) {
		if repo == "" {
			reply(w, M{"off": true, "version": version})
			return
		}
		v, err := checkUpdate(p["force"] == "1")
		if err != nil {
			fail(w, "actred")
			return
		}
		reply(w, M{"version": version, "new": v, "page": "https://github.com/" + repo + "/releases"})
	})
	api("actualiza/instala", func(w http.ResponseWriter, p map[string]string) {
		upd.Lock()
		v := upd.last
		if v == nil || upd.busy || upd.ready {
			upd.Unlock()
			reply(w, false)
			return
		}
		upd.busy, upd.done, upd.fail = true, 0, ""
		upd.Unlock()
		go func() {
			err := install(v)
			upd.Lock()
			upd.busy = false
			if err != nil {
				log.Print("actualizar: ", err)
				upd.fail = "actmal"
				if err.Error() == "permiso" {
					upd.fail = "actpermiso"
				}
			} else {
				upd.ready = true
			}
			upd.Unlock()
		}()
		reply(w, true)
	})
	api("actualiza/estado", func(w http.ResponseWriter, p map[string]string) {
		upd.Lock()
		defer upd.Unlock()
		pct := 0
		if upd.last != nil && upd.last.Size > 0 {
			pct = int(upd.done * 100 / upd.last.Size)
		}
		reply(w, M{"pct": pct, "fail": upd.fail, "ready": upd.ready})
	})
	api("actualiza/reinicia", func(w http.ResponseWriter, p map[string]string) {
		upd.Lock()
		ok := upd.ready
		upd.Unlock()
		reply(w, ok)
		if ok {
			go func() { time.Sleep(400 * time.Millisecond); relaunch() }()
		}
	})
}
