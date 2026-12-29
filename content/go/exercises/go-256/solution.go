package main

func LeerRenglon(teclas []int) []int {
    renglon := []int{}
    for _, tecla := range teclas {
        if tecla == 10 {
            return renglon
        }
        if tecla == 8 {
            if len(renglon) > 0 {
                renglon = renglon[:len(renglon)-1]
            }
        } else {
            renglon = append(renglon, tecla)
        }
    }
    return renglon
}

// Ya están hechas: pasan de letras a números, y al revés. Las usan las pruebas.
// Ahí, < es la tecla de borrar, y . es Enter. En Go, '<' es el número de esa letra.
func Teclas(texto string) []int {
    teclas := []int{}
    for i := 0; i < len(texto); i++ {
        tecla := int(texto[i])
        if texto[i] == '<' {
            tecla = 8
        }
        if texto[i] == '.' {
            tecla = 10
        }
        teclas = append(teclas, tecla)
    }
    return teclas
}

func Texto(numeros []int) string {
    texto := ""
    for _, numero := range numeros {
        texto = texto + string(rune(numero))
    }
    return texto
}