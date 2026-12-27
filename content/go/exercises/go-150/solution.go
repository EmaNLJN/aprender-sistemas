package main

func Stock(unidades int) string {
    if unidades > 0 {
        return "hay"
    } else {
        return "agotado"
    }
}