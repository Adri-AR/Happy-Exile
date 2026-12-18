//go:build !windows

package main

import (
	"fmt"
	"os"
	"os/exec"
)

func hide(c *exec.Cmd)            {}
func alert(s string)              { fmt.Println(s) }
func knownFolder(k string) string { return os.Getenv("HAPPY_" + k) }
func refreshIcon()                {}
func openURL(u string)            { fmt.Println("abrir", u) }
func focusWindow() bool           { return false }
func soloUna() bool               { return true }
func limit(pid int, mem uintptr)  {}
func memory() (int, int)          { return 0, 0 }
func openWindow(u string, gpu bool) {
	fmt.Println("Happy Exile está en", u)
	select {}
}
