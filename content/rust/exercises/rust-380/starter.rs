fn anotar_paquetes(paquetes: &[&str]) -> Vec<String> {
    let mut cuaderno = vec![];
    paquetes.iter().map(|paquete| cuaderno.push(format!("pasó {paquete}")));
    cuaderno
}