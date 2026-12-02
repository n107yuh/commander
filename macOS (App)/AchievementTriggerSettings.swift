//
//  AchievementTriggerSettings.swift
//  Commander (macOS)
//

import SwiftUI
import Observation

@Observable
final class AchievementTriggerSettings {
    static let shared = AchievementTriggerSettings()

    struct TriggerConfig: Codable {
        var phrases: [String]
        var matchAll: Bool
    }

    struct TriggerDef: Identifiable {
        let id: String
        let title: String
        let icon: String
        let tint: Color
        /// When true: player name must also appear in notes (checked separately from phrases).
        let requiresPlayerName: Bool
        /// When true: show a hint that {name} is a placeholder for the player's name.
        let namePlaceholderHint: Bool
        /// When true: show a hint that {victim} is also available (the other player involved).
        let victimPlaceholderHint: Bool
        /// When true: show a hint that {X} matches a number in the notes (see `numbers(...)`).
        var numberPlaceholderHint: Bool = false
        /// Overrides the generic placeholder hint when a trigger has special matching rules.
        var customHint: String? = nil
        let defaultConfig: TriggerConfig
    }

    static let definitions: [TriggerDef] = [
        TriggerDef(
            id: "pacifist",
            title: "Pacifist",
            icon: "peacesign",
            tint: Color(red: 0.35, green: 0.65, blue: 0.40),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(
                phrases: ["{name} did not attack", "{name} was a pacifist"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "flyonthewall",
            title: "Fly On The Wall",
            icon: "eye.fill",
            tint: Color(red: 0.50, green: 0.55, blue: 0.70),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(
                phrases: ["{name} fly on the wall", "{name} no damage", "{name} zero damage",
                          "{name} dealt no", "{name} didn't deal"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "infinitecombo",
            title: "And In That Moment...",
            icon: "infinity",
            tint: Color(red: 0.35, green: 0.70, blue: 0.85),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(
                phrases: ["{name} pulled off an infinite combo", "{name} infinite combo"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "52pickup",
            title: "Oops, Butterfingers",
            icon: "hand.raised.slash.fill",
            tint: Color(red: 0.72, green: 0.55, blue: 0.35),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(
                phrases: ["{name} dropped", "{name} butterfingers", "{name} cards on the floor",
                          "{name} 52 pickup"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "nice",
            title: "Nice",
            icon: "heart.fill",
            tint: Color(red: 0.40, green: 0.75, blue: 0.45),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(phrases: ["{name} 69"], matchAll: false)
        ),
        TriggerDef(
            id: "jake-wizard",
            title: "Wizard, You Shall Not Cast",
            icon: "wand.and.stars",
            tint: Color(red: 0.50, green: 0.25, blue: 0.75),
            requiresPlayerName: false,
            namePlaceholderHint: false,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(
                phrases: ["wizard", "didn't cast", "shall not cast", "no spells"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "margolis-graveyard",
            title: "Graveyard!?",
            icon: "trash.fill",
            tint: Color(red: 0.25, green: 0.40, blue: 0.30),
            requiresPlayerName: false,
            namePlaceholderHint: false,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(phrases: ["graveyard", "hand"], matchAll: true)
        ),
        TriggerDef(
            id: "pertman-wait",
            title: "WAIT!",
            icon: "hand.raised.fill",
            tint: Color(red: 0.85, green: 0.55, blue: 0.10),
            requiresPlayerName: false,
            namePlaceholderHint: false,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(phrases: ["wait", "pertman"], matchAll: true)
        ),
        TriggerDef(
            id: "noah-matthew",
            title: "404 Error: Thumb Not Found",
            icon: "hand.thumbsup.fill",
            tint: Color(red: 0.55, green: 0.65, blue: 0.90),
            requiresPlayerName: false,
            namePlaceholderHint: false,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(
                phrases: ["matthew woke", "matthew wake", "matthew asleep"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "nat20",
            title: "Natural 20",
            icon: "die.face.6.fill",
            tint: Color(red: 0.86, green: 0.70, blue: 0.11),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(
                phrases: ["{name} rolled a nat 20", "{name} rolled a natural 20",
                          "{name} nat 20", "{name} natural 20"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "nat1",
            title: "Natural 1",
            icon: "die.face.1.fill",
            tint: Color(red: 0.65, green: 0.15, blue: 0.15),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(
                phrases: ["{name} rolled a nat 1", "{name} rolled a natural 1",
                          "{name} nat 1", "{name} natural 1"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "solring-t1",
            title: "Turn 1 Sol Ring",
            icon: "circle",
            tint: Color(red: 0.80, green: 0.60, blue: 0.15),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(
                phrases: ["{name} turn 1 sol ring", "{name} sol ring turn 1", "{name} t1 sol ring"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "commanderdamagekill",
            title: "Commander Damage Kill",
            icon: "burst.fill",
            tint: Color(red: 0.70, green: 0.15, blue: 0.15),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: true,
            defaultConfig: TriggerConfig(
                phrases: ["{name} killed {victim} with commander damage", "{name} killed {victim} with commander dmg",
                          "{name} eliminated {victim} with commander damage"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "dickswidth",
            title: "A Dick's Width",
            icon: "1.circle.fill",
            tint: Color(red: 0.85, green: 0.35, blue: 0.20),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(
                phrases: ["{name} won with 1 life", "{name} won at 1 life", "{name} won on 1 life"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "milled",
            title: "Mill Out",
            icon: "books.vertical.fill",
            tint: Color(red: 0.55, green: 0.40, blue: 0.20),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: true,
            defaultConfig: TriggerConfig(
                phrases: ["{name} milled {victim} out", "{name} decked {victim} out", "{name} milled out {victim}"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "poison",
            title: "Poison Counters",
            icon: "cross.vial.fill",
            tint: Color(red: 0.25, green: 0.65, blue: 0.30),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: true,
            defaultConfig: TriggerConfig(
                phrases: ["{name} killed {victim} with poison", "{name} poisoned {victim} out",
                          "{name} killed {victim} with 10 poison counters"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "loophole",
            title: "Loophole",
            icon: "arrow.triangle.branch",
            tint: Color(red: 0.55, green: 0.35, blue: 0.75),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(
                phrases: ["{name} won via alternate win condition", "{name} alternate win con",
                          "{name} won with an alternate win condition"],
                matchAll: false
            )
        ),
        // The two numeric triggers below use {X} (a number captured from the notes) rather than
        // plain substring matching — see `numbers(notes:id:playerName:)`.
        TriggerDef(
            id: "negativelife",
            title: "Dead Man Walking",
            icon: "heart.slash.fill",
            tint: Color(red: 0.35, green: 0.55, blue: 0.35),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            numberPlaceholderHint: true,
            defaultConfig: TriggerConfig(
                phrases: ["{name} won with {X} life", "{name} won at {X} life", "{name} won on {X} life"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "planeswalkerult",
            title: "Unlimited Power!",
            icon: "bolt.fill",
            tint: Color(red: 0.30, green: 0.60, blue: 0.95),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            numberPlaceholderHint: true,
            // Deliberately the singular stem: "planeswalker" is a prefix of "planeswalkers" and
            // "ult" a prefix of "ults", so each phrase covers both the singular and plural wording.
            defaultConfig: TriggerConfig(
                phrases: ["{name} ult'ed with {X} planeswalker", "{name} used {X} planeswalker ult"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "flawlessvictory",
            title: "Flawless Victory",
            icon: "diamond.fill",
            tint: Color(red: 0.35, green: 0.75, blue: 0.90),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            defaultConfig: TriggerConfig(
                phrases: ["{name} took no damage", "{name} won without taking damage"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "totalannihilation",
            title: "Total Annihilation",
            icon: "burst.fill",
            tint: Color(red: 0.85, green: 0.30, blue: 0.15),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: true,
            customHint: "Phrases without {victim} describe the whole game. A phrase with {victim} counts only when it matches for every other player in the game — e.g. \"{name} killed {victim}\" noted once per opponent.",
            defaultConfig: TriggerConfig(
                phrases: ["{name} eliminated every player", "{name} killed everyone", "{name} killed {victim}"],
                matchAll: false
            )
        ),
        TriggerDef(
            id: "commanderinchief",
            title: "Commander in Chief",
            icon: "burst.fill",
            tint: Color(red: 0.80, green: 0.55, blue: 0.10),
            requiresPlayerName: false,
            namePlaceholderHint: true,
            victimPlaceholderHint: false,
            customHint: "Also earned automatically when your Commander Damage Kill phrase matches for every other player in the game. Earning this counts toward Total Annihilation too.",
            defaultConfig: TriggerConfig(
                phrases: ["{name} killed everyone with commander damage"],
                matchAll: false
            )
        ),
    ]

    private var configs: [String: TriggerConfig] = [:]
    private let udKey = "com.commander.achievementTriggers"

    init() { load() }

    func config(for id: String) -> TriggerConfig {
        configs[id] ?? (Self.definitions.first { $0.id == id }?.defaultConfig
                        ?? TriggerConfig(phrases: [], matchAll: false))
    }

    func setConfig(_ newConfig: TriggerConfig, for id: String) {
        configs[id] = newConfig
        save()
    }

    func isCustomized(for id: String) -> Bool {
        configs[id] != nil
    }

    func resetToDefault(for id: String) {
        configs.removeValue(forKey: id)
        save()
    }

    /// Returns true when the given notes (already lowercased) match this achievement's trigger config.
    /// `victimName` fills in `{victim}` for two-player triggers (e.g. commander damage kills); it's
    /// ignored by phrases that don't reference it.
    func matches(notes: String, id: String, playerName: String = "", victimName: String = "") -> Bool {
        let cfg = config(for: id)
        let def = Self.definitions.first { $0.id == id }
        let lower = notes.lowercased()
        let lowerName = playerName.lowercased()
        let lowerVictim = victimName.lowercased()

        if def?.requiresPlayerName == true, !lowerName.isEmpty {
            guard lower.contains(lowerName) else { return false }
        }

        guard !cfg.phrases.isEmpty else { return false }
        let substituted = cfg.phrases.map {
            $0.replacingOccurrences(of: "{name}", with: lowerName)
                .replacingOccurrences(of: "{victim}", with: lowerVictim)
                .lowercased()
        }

        return cfg.matchAll
            ? substituted.allSatisfy { lower.contains($0) }
            : substituted.contains { lower.contains($0) }
    }

    /// Whether the notes contain one of this achievement's whole-game phrases — those with no
    /// `{victim}` (e.g. "{name} killed everyone"). Phrases that name a victim are ignored here;
    /// see `matchesForEveryOpponent`.
    func matchesWholeGamePhrase(notes: String, id: String, playerName: String) -> Bool {
        let lower = notes.lowercased()
        let lowerName = playerName.lowercased()
        return config(for: id).phrases
            .filter { !$0.contains("{victim}") }
            .contains { lower.contains($0.replacingOccurrences(of: "{name}", with: lowerName).lowercased()) }
    }

    /// Whether, for EVERY listed opponent, at least one of this achievement's `{victim}` phrases
    /// matches the notes (e.g. "noah killed justin" and "noah killed jake" for a 3-player game).
    /// False when there are no opponents.
    func matchesForEveryOpponent(notes: String, id: String, playerName: String, opponentNames: [String]) -> Bool {
        guard !opponentNames.isEmpty else { return false }
        let lower = notes.lowercased()
        let lowerName = playerName.lowercased()
        let victimPhrases = config(for: id).phrases.filter { $0.contains("{victim}") }
        guard !victimPhrases.isEmpty else { return false }
        return opponentNames.allSatisfy { opponent in
            let lowerOpponent = opponent.lowercased()
            return victimPhrases.contains { phrase in
                lower.contains(
                    phrase.replacingOccurrences(of: "{name}", with: lowerName)
                        .replacingOccurrences(of: "{victim}", with: lowerOpponent)
                        .lowercased()
                )
            }
        }
    }

    /// Every number captured by this achievement's `{X}` phrases (e.g. "{name} won with {X} life"
    /// against notes reading "noah won with -3 life" yields [-3]). Phrases without `{X}` are
    /// skipped. A number found by more than one phrase at the same spot in the notes is counted
    /// once, so overlapping phrases can't double-count it.
    func numbers(notes: String, id: String, playerName: String = "") -> [Int] {
        let normalizedNotes = Self.normalize(notes)
        let lowerName = Self.normalize(playerName)
        var found: [Int: Int] = [:]   // location of the number in the notes -> value
        for phrase in config(for: id).phrases {
            let normalized = Self.normalize(phrase).replacingOccurrences(of: "{name}", with: lowerName)
            let pieces = normalized.components(separatedBy: "{x}")
            guard pieces.count > 1 else { continue }
            let pattern = pieces
                .map { NSRegularExpression.escapedPattern(for: $0).replacingOccurrences(of: " ", with: #"\s+"#) }
                .joined(separator: #"(-?\d+)"#)
            guard let regex = try? NSRegularExpression(pattern: pattern) else { continue }
            let range = NSRange(normalizedNotes.startIndex..., in: normalizedNotes)
            regex.enumerateMatches(in: normalizedNotes, range: range) { match, _, _ in
                guard let match else { return }
                // A phrase with several {X}s captures several numbers per match.
                for group in 1..<match.numberOfRanges {
                    guard let r = Range(match.range(at: group), in: normalizedNotes),
                          let value = Int(normalizedNotes[r]) else { continue }
                    found[match.range(at: group).location] = value
                }
            }
        }
        return Array(found.values)
    }

    /// Lowercases and folds typographic variants (curly apostrophes, unicode minus/dashes) to
    /// their plain ASCII forms so notes typed on any keyboard still match.
    private static func normalize(_ text: String) -> String {
        text.lowercased()
            .replacingOccurrences(of: "\u{2019}", with: "'")
            .replacingOccurrences(of: "\u{2212}", with: "-")
            .replacingOccurrences(of: "\u{2013}", with: "-")
    }

    private func load() {
        guard let data = UserDefaults.standard.data(forKey: udKey),
              let decoded = try? JSONDecoder().decode([String: TriggerConfig].self, from: data)
        else { return }
        configs = decoded
    }

    private func save() {
        if let data = try? JSONEncoder().encode(configs) {
            UserDefaults.standard.set(data, forKey: udKey)
        }
    }
}
