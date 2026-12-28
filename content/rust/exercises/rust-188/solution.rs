fn sube(abuelo: i32, padre: i32, nieto: i32) -> i32 {
    if abuelo < padre && padre < nieto {
        padre
    } else if abuelo > padre && padre > nieto {
        padre
    } else {
        nieto
    }
}