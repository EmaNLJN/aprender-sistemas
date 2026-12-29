fn seguir_en(paso: usize, hubo_falla: bool) -> usize {
    if hubo_falla {
        return paso;
    }
    paso + 1
}