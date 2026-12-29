package main

func LeerAncho(partes []int) int {
    return partes[0]<<24 | partes[1]<<16 | partes[2]<<8 | partes[3]
}