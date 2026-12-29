package main

func Arranca(sector []int) bool {
    if len(sector) != 512 {
        return false
    }
    ultimo := len(sector) - 2
    return sector[ultimo-1] == 85 && sector[ultimo] == 170
}

// Ya está hecha: arma un disco de 512 números, con la firma en ese lugar. La usan las pruebas.
func DiscoCon(lugar int) []int {
    sector := make([]int, 512)
    sector[lugar] = 85
    sector[lugar+1] = 170
    return sector
}