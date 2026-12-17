package main

import (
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

// refreshIcon pide al Explorador que vuelva a leer el icono del programa, por si guardaba el de otra versión.
func refreshIcon() {
	f, err := os.Executable()
	if err != nil {
		return
	}
	p, _ := syscall.UTF16PtrFromString(f)
	sh := syscall.NewLazyDLL("shell32.dll").NewProc("SHChangeNotify")
	sh.Call(0x2000, 0x1005, uintptr(unsafe.Pointer(p)), 0) // SHCNE_UPDATEITEM, SHCNF_PATHW | SHCNF_FLUSH
	sh.Call(0x08000000, 0x1000, 0, 0)                      // SHCNE_ASSOCCHANGED
}
func openURL(u string) {
	c := exec.Command("rundll32", "url.dll,FileProtocolHandler", u)
	hide(c)
	c.Start()
}

// openWindow abre Happy Exile como una ventana propia con Edge o Chrome o, si no están, en el navegador.
func openWindow(u string) {
	for _, base := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LOCALAPPDATA")} {
		for _, p := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`, `BraveSoftware\Brave-Browser\Application\brave.exe`} {
			f := filepath.Join(base, p)
			if base == "" {
				continue
			}
			if _, err := os.Stat(f); err != nil {
				continue
			}
			c := exec.Command(f, "--app="+u, "--user-data-dir="+filepath.Join(home, "ventana"), "--no-first-run", "--no-default-browser-check", "--window-size=1440,920", "--disable-sync")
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
