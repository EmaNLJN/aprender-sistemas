package main

func Informe(ventas map[string]int) string {
    var informe strings.Builder
    for _, producto := range slices.Sorted(maps.Keys(ventas)) {
        fmt.Fprintf(&informe, "%s: %d\n", producto, ventas[producto])
    }
    return informe.String()
}