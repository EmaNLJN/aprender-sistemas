package main

func cuantosCajones(fichas []int, capacidad int) int {
	cajones := [][]int{{}}
	for _, ficha := range fichas {
		posicion, esLaPrimera := slices.BinarySearchFunc(cajones, ficha, func(cajon []int, buscada int) int {
			if len(cajon) == 0 {
				return 1
			}
			return cajon[0] - buscada
		})
		if esLaPrimera {
			continue
		}
		elegido := max(posicion-1, 0)
		lugar, yaEsta := slices.BinarySearch(cajones[elegido], ficha)
		if yaEsta {
			continue
		}
		cajones[elegido] = slices.Insert(cajones[elegido], lugar, ficha)
		if len(cajones[elegido]) > capacidad {
			mitad := len(cajones[elegido]) / 2
			segundo := slices.Clone(cajones[elegido][mitad:])
			cajones[elegido] = cajones[elegido][:mitad]
			cajones = slices.Insert(cajones, elegido+1, segundo)
		}
	}
	return len(cajones)
}
