package main

func Mensajes(chat io.Reader) (map[string]int, error) {
    cuentas := map[string]int{}
    lector := bufio.NewScanner(chat)
    for lector.Scan() {
        nombre, _, ok := strings.Cut(lector.Text(), ": ")
        if ok {
            cuentas[nombre]++
        }
    }
    return cuentas, lector.Err()
}