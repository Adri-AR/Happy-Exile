package main

import (
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

func hide(c *exec.Cmd) {
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
}
func alert(s string) {
	t, _ := syscall.UTF16PtrFromString(s)
	h, _ := syscall.UTF16PtrFromString("Happy Exile")
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(h)), 0x30)
}

// knownFolder da la carpeta real de Documentos o Descargas, aunque el usuario la haya movido.
func knownFolder(k string) string {
	id := [16]byte{0xD0, 0x9A, 0xD3, 0xFD, 0x8F, 0x23, 0xAF, 0x46, 0xAD, 0xB4, 0x6C, 0x85, 0x48, 0x03, 0x69, 0xC7}
	if k == "down" {
		id = [16]byte{0x90, 0xE2, 0x4D, 0x37, 0x3F, 0x12, 0x65, 0x45, 0x91, 0x64, 0x39, 0xC4, 0x92, 0x5E, 0x46, 0x7B}
	}
	var p *uint16
	r, _, _ := syscall.NewLazyDLL("shell32.dll").NewProc("SHGetKnownFolderPath").Call(uintptr(unsafe.Pointer(&id)), 0, 0, uintptr(unsafe.Pointer(&p)))
	if r != 0 || p == nil {
		return ""
	}
	defer syscall.NewLazyDLL("ole32.dll").NewProc("CoTaskMemFree").Call(uintptr(unsafe.Pointer(p)))
	return syscall.UTF16ToString(unsafe.Slice(p, 1024)[:wlen(p)])
}
func wlen(p *uint16) int {
	n := 0
	for *(*uint16)(unsafe.Add(unsafe.Pointer(p), n*2)) != 0 {
		n++
	}
	return n
}

// refreshIcon pide al Explorador que vuelva a leer el icono de este archivo, y solo de este.
func refreshIcon() {
	f, err := os.Executable()
	if err != nil {
		return
	}
	p, _ := syscall.UTF16PtrFromString(f)
	syscall.NewLazyDLL("shell32.dll").NewProc("SHChangeNotify").Call(0x2000, 0x0005, uintptr(unsafe.Pointer(p)), 0) // SHCNE_UPDATEITEM, SHCNF_PATHW
}

// soloUna reserva un nombre en Windows: si ya lo tiene otro Happy Exile de este usuario, devuelve false.
var mutexHandle uintptr

func soloUna() bool {
	n, _ := syscall.UTF16PtrFromString(`Local\HappyExile-1b6c`)
	h, _, e := syscall.NewLazyDLL("kernel32.dll").NewProc("CreateMutexW").Call(0, 0, uintptr(unsafe.Pointer(n)))
	if h == 0 {
		return true // si Windows no deja crearlo, manda el puerto
	}
	mutexHandle = h
	return e != syscall.Errno(183) // ERROR_ALREADY_EXISTS
}

// focusWindow trae al frente la ventana que ya está abierta.
func focusWindow() bool {
	u := syscall.NewLazyDLL("user32.dll")
	t, _ := syscall.UTF16PtrFromString("Happy Exile")
	w, _, _ := u.NewProc("FindWindowW").Call(0, uintptr(unsafe.Pointer(t)))
	if w == 0 {
		return false
	}
	if m, _, _ := u.NewProc("IsIconic").Call(w); m != 0 {
		u.NewProc("ShowWindow").Call(w, 9)
	}
	u.NewProc("SetForegroundWindow").Call(w)
	return true
}

type jobLimits struct {
	ProcessTime, JobTime          int64
	Flags                         uint32
	MinSet, MaxSet                uintptr
	Active                        uint32
	Affinity                      uintptr
	Priority, Scheduling          uint32
	Io                            [6]uint64
	ProcMem, JobMem, PeakP, PeakJ uintptr
}

// limit pone tope de memoria y prioridad baja a un motor, y hace que se cierre si se cierra el programa.
func limit(pid int, mem uintptr) {
	k := syscall.NewLazyDLL("kernel32.dll")
	j, _, _ := k.NewProc("CreateJobObjectW").Call(0, 0)
	if j == 0 {
		return
	}
	l := jobLimits{Flags: 0x2000 | 0x100 | 0x20, Priority: 0x4000, ProcMem: mem}
	if r, _, e := k.NewProc("SetInformationJobObject").Call(j, 9, uintptr(unsafe.Pointer(&l)), unsafe.Sizeof(l)); r == 0 {
		log.Print("límites: ", e)
		return
	}
	h, _, _ := k.NewProc("OpenProcess").Call(0x0101, 0, uintptr(pid))
	if h == 0 {
		return
	}
	if r, _, e := k.NewProc("AssignProcessToJobObject").Call(j, h); r == 0 {
		log.Print("límites: ", e)
	}
	k.NewProc("CloseHandle").Call(h)
}

// memory da la memoria total y la libre del PC, en MB.
func memory() (int, int) {
	var m struct {
		Len, Load                                     uint32
		Total, Avail, TPage, APage, TVirt, AVirt, Ext uint64
	}
	m.Len = uint32(unsafe.Sizeof(m))
	syscall.NewLazyDLL("kernel32.dll").NewProc("GlobalMemoryStatusEx").Call(uintptr(unsafe.Pointer(&m)))
	return int(m.Total >> 20), int(m.Avail >> 20)
}
func openURL(u string) {
	c := exec.Command("rundll32", "url.dll,FileProtocolHandler", u)
	hide(c)
	c.Start()
}

// openWindow abre Happy Exile como una ventana propia con Edge o Chrome o, si no están, en el navegador.
func openWindow(u string, gpu bool) {
	for _, base := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LOCALAPPDATA")} {
		for _, p := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`, `BraveSoftware\Brave-Browser\Application\brave.exe`} {
			f := filepath.Join(base, p)
			if base == "" {
				continue
			}
			if _, err := os.Stat(f); err != nil {
				continue
			}
			a := []string{"--app=" + u, "--user-data-dir=" + filepath.Join(home, "ventana"), "--no-first-run", "--no-default-browser-check", "--window-size=1440,920", "--disable-sync", "--disable-extensions", "--disable-background-networking", "--disable-component-update"}
			if !gpu {
				a = append(a, "--disable-gpu")
			}
			c := exec.Command(f, a...)
			if c.Start() == nil {
				return
			}
		}
	}
	// sin navegador compatible: pestaña normal
	c := exec.Command("rundll32", "url.dll,FileProtocolHandler", u)
	hide(c)
	c.Run()
}
