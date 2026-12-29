package main

func Calcular(a []int, b []int, orden int) ([]int, int) {
    resultado := Sumar(a, b, 0)
    if orden == 1 {
        resultado = Restar(a, b)
    }
    if orden == 2 {
        resultado = []int{}
        for i := range a {
            resultado = append(resultado, LosDos(a[i], b[i]))
        }
    }
    return resultado, DioCero(resultado)
}

// Las de los ejercicios anteriores.
func Restar(a []int, b []int) []int {
    alReves := []int{}
    for _, cable := range b {
        alReves = append(alReves, Negar(cable))
    }
    return Sumar(a, alReves, 1)
}

func DioCero(cables []int) int {
    prendido := 0
    for _, cable := range cables {
        prendido = Alguno(prendido, cable)
    }
    return Negar(prendido)
}

// Ya está hecha: muestra el resultado y el aviso. La usan las pruebas.
func Mostrar(a int, b int, orden int) string {
    resultado, cero := Calcular(Cables(a), Cables(b), orden)
    return fmt.Sprint(Numero(resultado), " ", cero)
}

// Ya está hecha: suma columna por columna. acarreo es lo que recibe la primera.
func Sumar(a []int, b []int, acarreo int) []int {
    total := []int{}
    for i := range a {
        parcial := Distintos(a[i], b[i])
        total = append(total, Distintos(parcial, acarreo))
        acarreo = Alguno(LosDos(a[i], b[i]), LosDos(parcial, acarreo))
    }
    return total
}

func Distintos(a int, b int) int {
    medio := Nand(a, b)
    return Nand(Nand(a, medio), Nand(b, medio))
}

// Ya están hechas: pasan de número a ocho cables, y al revés. Las usan las pruebas.
func Cables(numero int) []int {
    cables := []int{}
    for range 8 {
        cables = append(cables, numero%2)
        numero = numero / 2
    }
    return cables
}

func Numero(cables []int) int {
    total := 0
    vale := 1
    for _, cable := range cables {
        total = total + cable*vale
        vale = vale * 2
    }
    return total
}

// Ya están hechas, todas con Nand por dentro.
func Negar(a int) int {
    return Nand(a, a)
}

func LosDos(a int, b int) int {
    return Negar(Nand(a, b))
}

func Alguno(a int, b int) int {
    return Nand(Negar(a), Negar(b))
}

func Nand(a int, b int) int {
    if a == 1 && b == 1 {
        return 0
    }
    return 1
}