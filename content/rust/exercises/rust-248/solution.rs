fn cartel(prendido: bool, boton: bool, puerta: bool) -> bool {
    (prendido || boton) && !puerta
}