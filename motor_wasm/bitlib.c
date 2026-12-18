#include "lua.h"
#include "lauxlib.h"
#include <stdint.h>
/* Biblioteca "bit" con la misma conducta que la de LuaJIT (enteros de 32 bits con signo). */
static int32_t tb(lua_State *L, int i){ double d = luaL_checknumber(L, i); d += 6755399441055744.0; union{double d; int32_t i[2];} u; u.d = d; return u.i[0]; }
static int push(lua_State *L, int32_t v){ lua_pushnumber(L, (lua_Number)v); return 1; }
static int b_tobit(lua_State *L){ return push(L, tb(L,1)); }
static int b_bnot(lua_State *L){ return push(L, ~tb(L,1)); }
#define VAR(name,op) static int name(lua_State *L){ int n=lua_gettop(L); int32_t r=tb(L,1); for(int i=2;i<=n;i++) r op##= tb(L,i); return push(L,r);} 
VAR(b_band,&) VAR(b_bor,|) VAR(b_bxor,^)
static int b_lshift(lua_State *L){ return push(L,(int32_t)((uint32_t)tb(L,1) << (tb(L,2)&31))); }
static int b_rshift(lua_State *L){ return push(L,(int32_t)((uint32_t)tb(L,1) >> (tb(L,2)&31))); }
static int b_arshift(lua_State *L){ return push(L,tb(L,1) >> (tb(L,2)&31)); }
static int b_rol(lua_State *L){ uint32_t x=(uint32_t)tb(L,1); int n=tb(L,2)&31; return push(L,(int32_t)((x<<n)|(x>>((32-n)&31)))); }
static int b_ror(lua_State *L){ uint32_t x=(uint32_t)tb(L,1); int n=tb(L,2)&31; return push(L,(int32_t)((x>>n)|(x<<((32-n)&31)))); }
static int b_bswap(lua_State *L){ return push(L,(int32_t)__builtin_bswap32((uint32_t)tb(L,1))); }
static int b_tohex(lua_State *L){ uint32_t x=(uint32_t)tb(L,1); int n=lua_isnone(L,2)?8:(int)tb(L,2); const char *h="0123456789abcdef"; if(n<0){n=-n;h="0123456789ABCDEF";} if(n>8)n=8; char b[9]; for(int i=n-1;i>=0;i--){b[i]=h[x&15];x>>=4;} lua_pushlstring(L,b,n); return 1; }
static const luaL_Reg R[]={{"tobit",b_tobit},{"bnot",b_bnot},{"band",b_band},{"bor",b_bor},{"bxor",b_bxor},{"lshift",b_lshift},{"rshift",b_rshift},{"arshift",b_arshift},{"rol",b_rol},{"ror",b_ror},{"bswap",b_bswap},{"tohex",b_tohex},{0,0}};
int luaopen_bit(lua_State *L){ luaL_newlib(L,R); return 1; }
