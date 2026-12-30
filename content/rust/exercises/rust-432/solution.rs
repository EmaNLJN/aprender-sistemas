fn el_solitario(numeros: &[i32]) -> i32 {
    let mut vistos_una_vez = 0;
    let mut vistos_dos_veces = 0;
    for &numero in numeros {
        vistos_una_vez = (vistos_una_vez ^ numero) & !vistos_dos_veces;
        vistos_dos_veces = (vistos_dos_veces ^ numero) & !vistos_una_vez;
    }
    vistos_una_vez
}
