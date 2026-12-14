#define _GNU_SOURCE
#include <dlfcn.h>
#include <sys/socket.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#include <string.h>
int bind(int fd,const struct sockaddr *addr,socklen_t n){
    int (*next_bind)(int,const struct sockaddr *,socklen_t)=dlsym(RTLD_NEXT,"bind");
    if(addr && addr->sa_family==AF_INET){
        struct sockaddr_in local;
        memcpy(&local,addr,sizeof(local));local.sin_addr.s_addr=htonl(INADDR_LOOPBACK);
        return next_bind(fd,(const struct sockaddr *)&local,sizeof(local));
    }
    if(addr && addr->sa_family==AF_INET6){
        struct sockaddr_in6 local;
        memcpy(&local,addr,sizeof(local));local.sin6_addr=in6addr_loopback;
        return next_bind(fd,(const struct sockaddr *)&local,sizeof(local));
    }
    return next_bind(fd,addr,n);
}
