#ifndef _SETJMP_H
#define _SETJMP_H
typedef struct { void *func_invocation_id; unsigned label; struct { void *env; int val; } arg; } jmp_buf[1];
int setjmp(jmp_buf) __attribute__((returns_twice));
int _setjmp(jmp_buf) __attribute__((returns_twice));
void longjmp(jmp_buf, int) __attribute__((noreturn));
void _longjmp(jmp_buf, int) __attribute__((noreturn));
#endif
