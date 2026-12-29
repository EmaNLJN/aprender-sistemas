struct Mmu {
    mapa: Vec<usize>,
    recuerdos: Vec<(usize, usize)>,
}

fn traducir(mmu: &mut Mmu, pagina: usize) -> usize {
    for (anotada, marco) in &mmu.recuerdos {
        if *anotada == pagina {
            return *marco;
        }
    }
    let marco = mmu.mapa[pagina];
    mmu.recuerdos.push((pagina, marco));
    marco
}

fn cambiar_de_programa(mmu: &mut Mmu, mapa: Vec<usize>) {
    mmu.recuerdos.clear();
    mmu.mapa = mapa;
}

// Ya está hecha: una MMU con el mapa del primer programa. La usan las pruebas.
fn encender() -> Mmu {
    Mmu { mapa: vec![3, 8], recuerdos: vec![] }
}