/* Motor de Happy Exile para WebAssembly: Lua 5.2 + bit + lua-utf8, sin bucle de entrada.
   he_init() arranca el motor; he_call() atiende la petición dejada en he_buffer() y devuelve el tamaño de la respuesta (he_result()). */
#include "lua.h"
#include "lauxlib.h"
#include "lualib.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
int luaopen_bit(lua_State *L);
int luaopen_utf8(lua_State *L);
static lua_State *L;
static char *res; static size_t reslen;
static void guarda(const char *s, size_t n){ free(res); res = malloc(n + 1); memcpy(res, s, n); res[n] = 0; reslen = n; }
__attribute__((export_name("he_init")))
int he_init(void){
  if (chdir("/src") != 0) { guarda("no encuentro /src", 17); return 2; }
  L = luaL_newstate(); luaL_openlibs(L);
  luaL_requiref(L, "bit", luaopen_bit, 1); lua_pop(L, 1);
  lua_getglobal(L, "package"); lua_getfield(L, -1, "preload"); lua_pushcfunction(L, luaopen_utf8); lua_setfield(L, -2, "lua-utf8"); lua_pop(L, 2);
  lua_pushboolean(L, 1); lua_setglobal(L, "HAPPY_REACTOR");
  lua_newtable(L); lua_setglobal(L, "arg");
  if (luaL_dofile(L, "../compat52.lua") || luaL_dofile(L, "../puente.lua")) { const char *e = lua_tostring(L, -1); guarda(e, strlen(e)); return 1; }
  return 0;
}
__attribute__((export_name("he_buffer")))
char *he_buffer(int n){ free(res); res = malloc(n + 1); res[n] = 0; reslen = n; return res; }
__attribute__((export_name("he_call")))
int he_call(void){
  lua_getglobal(L, "HAPPY_ATENDER"); lua_pushlstring(L, res, reslen);
  if (lua_pcall(L, 1, 2, 0)) { const char *e = lua_tostring(L, -1); guarda(e, strlen(e)); return -1; }
  size_t n; const char *s = lua_tolstring(L, -2, &n); guarda(s, n);
  lua_getglobal(L, "HAPPY_LIMPIAR"); lua_pushvalue(L, -2); lua_pcall(L, 1, 0, 0);
  lua_pop(L, 2);
  return (int)n;
}
__attribute__((export_name("he_result")))
const char *he_result(void){ return res; }
int main(void){ return 0; }
