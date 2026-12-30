package main

func caminoMasLargo(seEntraDesde []int) int {
	haciaAbajo := make([]int, len(seEntraDesde))
	masLargo := 0
	for cuarto := len(seEntraDesde) - 1; cuarto >= 1; cuarto-- {
		anterior := seEntraDesde[cuarto]
		porAca := haciaAbajo[cuarto] + 1
		masLargo = max(masLargo, haciaAbajo[anterior]+porAca)
		haciaAbajo[anterior] = max(haciaAbajo[anterior], porAca)
	}
	return masLargo
}
