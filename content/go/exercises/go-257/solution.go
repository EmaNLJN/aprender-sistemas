package main

type Consola struct {
    Ancho  int
    Cursor int
    Letras []int
}

func Anotar(c *Consola, letra int) {
    if letra == 10 {
        c.Cursor = (c.Cursor/c.Ancho + 1) * c.Ancho
    } else {
        c.Letras[c.Cursor] = letra
        c.Cursor = c.Cursor + 1
    }
    if c.Cursor == len(c.Letras) {
        Desplazar(c)
    }
}

// Ya está hecha: sube todo un renglón, y deja el cursor al comienzo del último.
func Desplazar(c *Consola) {
    ultimo := len(c.Letras) - c.Ancho
    for i := range c.Letras {
        if i < ultimo {
            c.Letras[i] = c.Letras[i+c.Ancho]
        } else {
            c.Letras[i] = 32
        }
    }
    c.Cursor = ultimo
}

// Ya está hecha: escribe un texto y muestra la pantalla. La usan las pruebas.
// Pone | entre los renglones, y _ en los lugares vacíos.
func Ver(ancho int, alto int, texto string) string {
    c := &Consola{Ancho: ancho, Letras: make([]int, ancho*alto)}
    for i := range c.Letras {
        c.Letras[i] = 32
    }
    for i := 0; i < len(texto); i++ {
        Anotar(c, int(texto[i]))
    }
    pantalla := ""
    for i, letra := range c.Letras {
        if i > 0 && i%ancho == 0 {
            pantalla = pantalla + "|"
        }
        if letra == 32 {
            pantalla = pantalla + "_"
        } else {
            pantalla = pantalla + string(rune(letra))
        }
    }
    return pantalla
}