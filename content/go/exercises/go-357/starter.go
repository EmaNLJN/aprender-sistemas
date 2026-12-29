package main

func Informe(ventas map[string]int) string {
    productos := slices.Collect(maps.Keys(ventas))
    return strings.Join(productos, ", ")
}