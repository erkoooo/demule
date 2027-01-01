// Was macOS 10.9 noch nicht kennt
#pragma once
#include <AvailabilityMacros.h>
#include <sys/time.h>
#include <time.h>
#include <mach/mach_time.h>
#ifndef CLOCK_REALTIME
typedef int clockid_t;
#define CLOCK_REALTIME 0
#define CLOCK_MONOTONIC 6
#define CLOCK_PROCESS_CPUTIME_ID 12
static inline int clock_gettime(clockid_t c,struct timespec *t){
  if(c==CLOCK_REALTIME){struct timeval v;gettimeofday(&v,0);t->tv_sec=v.tv_sec;t->tv_nsec=v.tv_usec*1000;return 0;}
  static mach_timebase_info_data_t b;if(!b.denom)mach_timebase_info(&b);
  unsigned long long n=(unsigned long long)((__uint128_t)mach_absolute_time()*b.numer/b.denom);t->tv_sec=n/1000000000ULL;t->tv_nsec=n%1000000000ULL;return 0;
}
#endif
