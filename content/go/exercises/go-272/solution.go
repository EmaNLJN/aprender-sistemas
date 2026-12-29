package main

func QueMarcoVaciar(usado []bool, aguja int) int {
    for usado[aguja] {
        usado[aguja] = false
        aguja = (aguja + 1) % len(usado)
    }
    return aguja
}