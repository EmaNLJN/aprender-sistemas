package main

func Agrupar[T any](cosas []T, monton func(T) string) map[string][]T {
    grupos := map[string][]T{}
    return grupos
}