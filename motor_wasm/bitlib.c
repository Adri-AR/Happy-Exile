#include "lua.h"
#include "lauxlib.h"
#include <stdint.h>
#include <math.h>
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

/* Versiones en C de AND64/OR64/XOR64/NOT64 y MatchKeywordFlags de Data/Global.lua (mismo resultado, mucho más rápidas
   con un intérprete normal: PoB las llama en sus bucles más calientes). */
#define P32 4294967296.0
static int32_t tbd(double d){ d += 6755399441055744.0; union{double d; int32_t i[2];} u; u.d = d; return u.i[0]; }
static double comb(int32_t hi, int32_t lo){ return (double)(hi & 0x1FFFFF) * P32 + (double)lo; }
static double hpart(double a){ return floor(a / P32); }
static double lpart(double a){ return a - floor(a / P32) * P32; }
static double and2(double a, double b){ return comb(tbd(hpart(a)) & tbd(hpart(b)), tbd(lpart(a)) & tbd(lpart(b))); }
static double or2(double a, double b){ return comb(tbd(hpart(a)) | tbd(hpart(b)), tbd(lpart(a)) | tbd(lpart(b))); }
static double xor2(double a, double b){ return comb(tbd(hpart(a)) ^ tbd(hpart(b)), tbd(lpart(a)) ^ tbd(lpart(b))); }
static double not1(double a){ double h = (double)~tbd(hpart(a)), l = (double)~tbd(lpart(a)); if (h < 0) h += P32; if (l < 0) l += P32; return (double)(tbd(h) & 0x1FFFFF) * P32 + l; }
#define V64(name, f) static int name(lua_State *L){ if (lua_isnoneornil(L, 2)) { if (lua_toboolean(L, 1)) lua_pushvalue(L, 1); else lua_pushnumber(L, 0); return 1; } \
  double r = f(luaL_checknumber(L, 1), luaL_checknumber(L, 2)); int n = lua_gettop(L); if (n > 8) n = 8; \
  for (int i = 3; i <= n && !lua_isnil(L, i); i++) r = f(r, luaL_checknumber(L, i)); lua_pushnumber(L, r); return 1; }
V64(h_and, and2) V64(h_or, or2) V64(h_xor, xor2)
static int h_not(lua_State *L){ lua_pushnumber(L, not1(luaL_checknumber(L, 1))); return 1; }
static int h_mkf(lua_State *L){
  double k = luaL_checknumber(L, 1), m = luaL_checknumber(L, 2), MA = 1073741824.0, mask = not1(MA);
  int all = and2(m, MA) != 0; double mm = and2(m, mask), km = and2(k, mask);
  lua_pushboolean(L, all ? and2(km, mm) == mm : (mm == 0 || and2(km, mm) != 0)); return 1; }
static const luaL_Reg R[]={{"tobit",b_tobit},{"bnot",b_bnot},{"band",b_band},{"bor",b_bor},{"bxor",b_bxor},{"lshift",b_lshift},{"rshift",b_rshift},{"arshift",b_arshift},{"rol",b_rol},{"ror",b_ror},{"bswap",b_bswap},{"tohex",b_tohex},{"he_and64",h_and},{"he_or64",h_or},{"he_xor64",h_xor},{"he_not64",h_not},{"he_mkf",h_mkf},{0,0}};
int luaopen_bit(lua_State *L){ luaL_newlib(L,R); return 1; }
