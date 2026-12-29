package main

type Hora struct {
    Horas   int
    Minutos int
}

func (h Hora) ToString() string {
    return fmt.Sprintf("%02d:%02d", h.Horas, h.Minutos)
}

func Cartel(destino string, sale Hora) string {
    return fmt.Sprint(destino, " · sale a las ", sale)
}

func Demorar(sale Hora, minutos int) Hora {
    total := sale.Horas*60 + sale.Minutos + minutos
    return Hora{total / 60 % 24, total % 60}
}