package main

func Mensajes(chat io.Reader) (map[string]int, error) {
    cuentas := map[string]int{}
    lector := bufio.NewScanner(chat)
    for lector.Scan() {
    }
    return cuentas, lector.Err()
}