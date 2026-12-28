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
    if len(todos) > capacidad {
        medio := len(todos) / 2
        return [][]int{todos[:medio], todos[medio:]}
    }
    return [][]int{todos}
}