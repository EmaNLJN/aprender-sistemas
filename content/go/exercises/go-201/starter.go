package main

func Guardar(pagina []int, precio int, capacidad int) [][]int {
    todos := []int{}
    for _, otro := range pagina {
        if otro < precio {
            todos = append(todos, otro)
        }
    }
    todos = append(todos, precio)
    for _, otro := range pagina {
        if otro > precio {
            todos = append(todos, otro)
        }
    }
    // ¿y si no entran en una sola página?
    return [][]int{todos}
}