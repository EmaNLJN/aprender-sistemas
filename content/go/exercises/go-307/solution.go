package main

type Recuerdo struct {
    Programa int
    Pagina   int
    Marco    int
    DeTodos  bool
}

func MarcoDe(recuerdos []Recuerdo, programa int, pagina int) int {
    for _, r := range recuerdos {
        if r.Pagina == pagina && (r.DeTodos || r.Programa == programa) {
            return r.Marco
        }
    }
    return -1
}

func OlvidarA(recuerdos []Recuerdo, programa int) []Recuerdo {
    quedan := []Recuerdo{}
    for _, r := range recuerdos {
        if r.DeTodos || r.Programa != programa {
            quedan = append(quedan, r)
        }
    }
    return quedan
}

// Ya están hechos: cuatro recuerdos de dos programas. La página 90 es del kernel, y vale para todos.
func Anotados() []Recuerdo {
    return []Recuerdo{
        {Programa: 1, Pagina: 0, Marco: 3},
        {Programa: 2, Pagina: 0, Marco: 5},
        {Programa: 1, Pagina: 90, Marco: 8, DeTodos: true},
        {Programa: 2, Pagina: 4, Marco: 7},
    }
}