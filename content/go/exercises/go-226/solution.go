package main

type Mascota struct {
    Hambre  int
    Energia int
}

func Alimentar(m *Mascota, comida int) {
    if m == nil {
        return
    }
    m.Hambre = m.Hambre - comida
    if m.Hambre < 0 {
        m.Hambre = 0
    }
    m.Energia = m.Energia + 1
}