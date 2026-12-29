package main

func LeerAncho(partes []int) int {
    return partes[0] | partes[1]<<8 | partes[2]<<16 | partes[3]<<24
}