package main

func SumarDesde(inicio *int32, cuantos int) int32 {
    cruda := unsafe.Pointer(inicio)
    var suma int32
    for range cuantos {
        suma = suma + *(*int32)(unsafe.Add(cruda, 0)) // ¿siempre el mismo?
    }
    return suma
}