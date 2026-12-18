/* setjmp/longjmp para WebAssembly (LLVM 18): tabla de saltos y lanzamiento con excepciones nativas. */
#include <stdlib.h>
typedef struct { int id; unsigned label; struct { void *env; int val; } arg; } jb_t;
static int temp_ret0, setjmp_id;
int getTempRet0(void){ return temp_ret0; }
void setTempRet0(int v){ temp_ret0 = v; }
int *saveSetjmp(jb_t *env, int label, int *table, int size){
  int i = 0; setjmp_id++; env->id = setjmp_id;
  while (i < size) {
    if (table[i*2] == 0) { table[i*2] = setjmp_id; table[i*2+1] = label; table[i*2+2] = 0; temp_ret0 = size; return table; }
    i++;
  }
  size *= 2; table = realloc(table, 8*(size+1));
  table = saveSetjmp(env, label, table, size); temp_ret0 = size; return table;
}
int testSetjmp(int id, int *table, int size){
  for (int i = 0; i < size; i++) { int c = table[i*2]; if (c == 0) break; if (c == id) return table[i*2+1]; }
  return 0;
}
void __wasm_longjmp(void *env, int val){ jb_t *j = env; j->arg.env = env; j->arg.val = val ? val : 1; __builtin_wasm_throw(1, &j->arg); }
/* WASI no tiene procesos ni archivos temporales con nombre */
int system(const char *c){ (void)c; return -1; }
char *tmpnam(char *s){ (void)s; return 0; }
#include <stdio.h>
#include <time.h>
FILE *tmpfile(void){ return 0; }
clock_t clock(void){ struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return (clock_t)(t.tv_sec * 1000000L + t.tv_nsec / 1000); }
