package main

func cuantasTablas(paginas []int) int {
	total := 1
	for _, cables := range []int{9, 18, 27} {
		caminos := map[int]bool{}
		for _, pagina := range paginas {
			caminos[pagina>>cables] = true
		}
		total += len(caminos)
	}
	return total
}
