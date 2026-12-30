package main

func dondeQueda(ordenes [][2]int) int {
	const divisor = 1_000_000_007
	abiertos := [][2]int{}
	total := 0
	for _, par := range ordenes {
		orden, n := par[0], par[1]
		switch orden {
		case 1:
			total = (total + n) % divisor
		case 2:
			abiertos = append(abiertos, [2]int{total, n})
			total = 0
		default:
			antes, veces := abiertos[len(abiertos)-1][0], abiertos[len(abiertos)-1][1]
			abiertos = abiertos[:len(abiertos)-1]
			total = (antes + total*veces) % divisor
		}
	}
	return total
}
