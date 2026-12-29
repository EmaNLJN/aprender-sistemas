package main

func Partir(direccion int, cables int) (int, int) {
    return direccion >> cables, direccion & (1<<cables - 1)
}

func Juntar(pagina int, lugar int, cables int) int {
    return pagina<<cables | lugar
}