package main

func viajes(marcos []int, desde int, cuantos int) int {
	if cuantos == 0 {
		return 0
	}
	primera := desde / 4096
	ultima := (desde + cuantos - 1) / 4096
	total := 0
	for pagina := primera; pagina <= ultima; pagina++ {
		if marcos[pagina] == 0 {
			return 0
		}
		if pagina == primera || marcos[pagina] != marcos[pagina-1]+1 {
			total++
		}
	}
	return total
}
