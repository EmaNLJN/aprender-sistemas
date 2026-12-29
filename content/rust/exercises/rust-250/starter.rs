fn proximo_paso(contador: u8, salta: bool, destino: u8) -> u8 {
    let mut lugar = contador;
    if salta {
        lugar = destino;
    }
    lugar + 1
}