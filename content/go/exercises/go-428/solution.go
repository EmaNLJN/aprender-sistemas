package main

func marcosCompartidos(uno []int, otro []int) int {
	sinContar := map[int]bool{}
	for _, marco := range uno {
		if marco != 0 {
			sinContar[marco] = true
		}
	}
	compartidos := 0
	for _, marco := range otro {
		if sinContar[marco] {
			compartidos++
			delete(sinContar, marco)
		}
	}
	return compartidos
}
