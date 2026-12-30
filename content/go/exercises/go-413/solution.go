package main

func enComun(una string, otra string) int {
	largo := 0
	for largo < len(una) && largo < len(otra) && una[largo] == otra[largo] {
		largo++
	}
	return largo
}

func letrasJustas(palabras string) int {
	ordenadas := strings.Fields(palabras)
	slices.Sort(ordenadas)
	total := 0
	for i, palabra := range ordenadas {
		compartidas := 0
		if i > 0 {
			compartidas = enComun(palabra, ordenadas[i-1])
		}
		if i+1 < len(ordenadas) {
			compartidas = max(compartidas, enComun(palabra, ordenadas[i+1]))
		}
		total += min(len(palabra), compartidas+1)
	}
	return total
}
