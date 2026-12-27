fn abrigo(grados: i32) -> &'static str {
    if grados < 10 {
        "campera"
    } else if grados < 20 {
        "buzo"
    } else {
        "remera"
    }
}