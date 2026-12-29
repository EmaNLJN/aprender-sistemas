package main

type Mascota struct {
    Hambre  int
    Energia int
}

func Alimentar(m *Mascota, comida int) {
    copia := *m // ¿quién come?
    copia.Hambre = copia.Hambre - comida
    copia.Energia = copia.Energia + 1
}