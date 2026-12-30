package main

func elSolitario(numeros []int) int {
	vistosUnaVez, vistosDosVeces := 0, 0
	for _, numero := range numeros {
		vistosUnaVez = (vistosUnaVez ^ numero) &^ vistosDosVeces
		vistosDosVeces = (vistosDosVeces ^ numero) &^ vistosUnaVez
	}
	return vistosUnaVez
}
