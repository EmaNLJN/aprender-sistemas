fn explicar(nota: u64) -> &'static str {
    if nota & 4 == 0 {
        return "error del kernel";
    }
    if nota & 1 == 0 {
        return "traer la página";
    }
    if nota & 2 != 0 {
        return "no se puede escribir";
    }
    "no se puede leer"
}