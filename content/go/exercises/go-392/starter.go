package main

type Partida struct {
    Jugador string `json:"jugador"`
    Nivel   int
    Vidas   int
}

func Guardar(salida io.Writer, partida Partida) error {
    return json.NewEncoder(salida).Encode(partida.Jugador)
}

func Cargar(entrada io.Reader) (Partida, error) {
    return Partida{}, nil
}