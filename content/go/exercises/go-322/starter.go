package main

type Club struct {
    Invitados        []int
    Socios           []int
    LugaresInvitados int
    LugaresSocios    int
}

// Ya está hecha: entrega la lista sin esa página, y si estaba.
func Sacar(lista []int, pagina int) ([]int, bool) {
    quedan := []int{}
    estaba := false
    for _, otra := range lista {
        if otra == pagina {
            estaba = true
        } else {
            quedan = append(quedan, otra)
        }
    }
    return quedan, estaba
}

func Usar(c *Club, pagina int) bool {
    _, estaba := Sacar(c.Invitados, pagina)
    if estaba {
        return true
    }
    c.Invitados = append(c.Invitados, pagina)
    if len(c.Invitados) > c.LugaresInvitados {
        c.Invitados = c.Invitados[1:]
    }
    return false
}

// Ya está hecho: un club vacío.
func Fundar(invitados int, socios int) *Club {
    return &Club{LugaresInvitados: invitados, LugaresSocios: socios}
}