package main

type Computadora struct {
    Prometido [][]int
    Mapas     [][]int
    Actual    int
    Recuerdos map[int]int
    Libres    []int
    Memoria   []int
    Caminatas int
}

func Cambiar(c *Computadora, programa int) {
    if programa != c.Actual {
        c.Actual = programa
        c.Recuerdos = map[int]int{}
    }
}

func Ubicar(c *Computadora, direccion int, escribe bool) int {
    pagina := direccion >> 4
    renglon, anotado := c.Recuerdos[pagina]
    if !anotado {
        c.Caminatas++
        if c.Mapas[c.Actual][pagina]&1 == 0 && !AtenderFalla(c, pagina) {
            return -1
        }
        renglon = c.Mapas[c.Actual][pagina]
        c.Recuerdos[pagina] = renglon
    }
    if escribe && renglon&2 == 0 {
        return -1
    }
    return renglon>>4<<4 | direccion&15
}

// Ya está hecha: el kernel. Si la página estaba prometida al programa actual,
// le da un marco, y la anota en su mapa.
func AtenderFalla(c *Computadora, pagina int) bool {
    permisos := c.Prometido[c.Actual][pagina]
    if permisos == 0 || len(c.Libres) == 0 {
        return false
    }
    c.Mapas[c.Actual][pagina] = c.Libres[0]<<4 | permisos
    c.Libres = c.Libres[1:]
    return true
}

// Ya están hechas: lo único que ven los programas. Leer entrega -1 si hay que cerrarlo.
func Escribir(c *Computadora, direccion int, dato int) bool {
    casillero := Ubicar(c, direccion, true)
    if casillero == -1 {
        return false
    }
    c.Memoria[casillero] = dato
    return true
}

func Leer(c *Computadora, direccion int) int {
    casillero := Ubicar(c, direccion, false)
    if casillero == -1 {
        return -1
    }
    return c.Memoria[casillero]
}

// Dos programas. La página 2 de los dos es el marco 1, que comparten: el 0 la escribe,
// y el 1 sólo la lee.
func Encender() *Computadora {
    return &Computadora{
        Prometido: [][]int{{7, 0, 7}, {7, 5, 5}},
        Mapas:     [][]int{{0, 0, 0x17}, {0, 0, 0x15}},
        Recuerdos: map[int]int{},
        Libres:    []int{2, 3, 4},
        Memoria:   make([]int, 80),
    }
}