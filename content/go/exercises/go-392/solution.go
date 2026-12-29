package main

type Partida struct {
    Jugador string `json:"jugador"`
    Nivel   int    `json:"nivel"`
    Vidas   int    `json:"vidas"`
}

func Guardar(salida io.Writer, partida Partida) error {
    return json.NewEncoder(salida).Encode(partida)
}

func Cargar(entrada io.Reader) (Partida, error) {
    var partida Partida
    err := json.NewDecoder(entrada).Decode(&partida)
    return partida, err
}