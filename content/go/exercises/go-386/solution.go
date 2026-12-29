package main

func Agrupar[T any](cosas []T, monton func(T) string) map[string][]T {
    grupos := map[string][]T{}
    for _, cosa := range cosas {
        nombre := monton(cosa)
        grupos[nombre] = append(grupos[nombre], cosa)
    }
    return grupos
}